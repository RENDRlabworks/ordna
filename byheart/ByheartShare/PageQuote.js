// Runs in the Safari page being shared and hands back the selected text, title and author.
var PageQuote = function () {};

PageQuote.prototype = {
  run: function (args) {
    var meta = function (names) {
      for (var i = 0; i < names.length; i++) {
        var tag = document.querySelector('meta[name="' + names[i] + '"], meta[property="' + names[i] + '"]');
        if (tag && tag.content) return tag.content;
      }
      return "";
    };
    args.completionFunction({
      selection: String(window.getSelection()),
      title: meta(["og:title"]) || document.title,
      author: meta(["author", "article:author"]),
    });
  },
};

var ExtensionPreprocessingJS = new PageQuote();
