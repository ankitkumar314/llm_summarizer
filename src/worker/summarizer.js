const { ChatOpenAI } = require("@langchain/openai");
require("dotenv").config();

const llm = new ChatOpenAI({
  model: "deepseek-reasoner",
  temperature: 0.3,
  configuration: {
    baseURL: process.env.DEEPSEEK_BASE_URL,
  },
  apiKey: process.env.DEEPSEEK_API_KEY,
});

async function summarize(text) {
  const prompt = `
Summarize the following content in a concise paragraph:

${text}
`;

  const response = await llm.invoke(prompt);
  return response.content;
}

module.exports = { summarize };