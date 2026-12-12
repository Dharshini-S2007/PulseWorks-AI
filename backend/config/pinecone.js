const { Pinecone } = require("@pinecone-database/pinecone");

let pineconeIndex = null;

const getPineconeIndex = () => {
  if (pineconeIndex) {
    return pineconeIndex;
  }

  const apiKey = process.env.PINECONE_API_KEY;
  const indexName = process.env.PINECONE_INDEX_NAME;

  if (!apiKey || !indexName) {
    throw new Error("Pinecone environment variables are missing.");
  }

  const pinecone = new Pinecone({
    apiKey
  });

  pineconeIndex = pinecone.index({
    name: indexName
  });

  return pineconeIndex;
};

module.exports = getPineconeIndex;