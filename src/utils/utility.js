const crypto = require("crypto");
const axios = require("axios");
const { JSDOM } = require("jsdom");
const { Readability } = require("@mozilla/readability");

function hashContent(content) {
  return crypto
    .createHash("sha256")
    .update(content)
    .digest("hex");
}




async function extractContentFromURL(url, headers = {}) {
  const { data } = await axios.get(url, {
    timeout: 10000,
    headers: {
      "User-Agent": "SummarizationBot/1.0 (Educational Project; Node.js)",
      ...headers,
    },
  });
  const dom = new JSDOM(data, { url });

  const reader = new Readability(dom.window.document);
  const article = reader.parse();

  return article?.textContent || "";
}



function limitWords(text, maxWords = 10000) {
  const words = text.split(/\s+/);

  if (words.length <= maxWords) {
    return {
      text,
      truncated: false,
      originalWordCount: words.length,
    };
  }

  const limitedText = words.slice(0, maxWords).join(" ");

  return {
    text: limitedText,
    truncated: true,
    originalWordCount: words.length,
  };
}


module.exports = { hashContent, extractContentFromURL, limitWords };