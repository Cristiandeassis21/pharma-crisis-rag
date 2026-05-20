import express, { Request, Response } from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import { PGVectorStore } from "@langchain/pgvector";
import { OpenAIEmbeddings, ChatOpenAI } from "@langchain/openai";
import { createRetrievalChain } from "langchain/chains/retrieval";
import { createStuffDocumentsChain } from "langchain/chains/combine_documents";
import { ChatPromptTemplate } from "@langchain/core/prompts";

const app = express();
const PORT = process.env.PORT || 8001;

app.use(cors());
app.use(express.json());

// Conexão com o banco vetorial
const pool = new Pool({ connectionString: process.env.VECTOR_DB_URL });

app.post('/api/chat', async (req: Request, res: Response): Promise<void> => {
  const { question } = req.body;
  console.log(`[AI Gateway] Processando pergunta: ${question}`);

  try {
    // 1. Inicializar Embeddings e Vector Store
    const embeddings = new OpenAIEmbeddings({
      openAIApiKey: process.env.OPENAI_API_KEY,
      modelName: "text-embedding-3-small"
    });

    const vectorStore = await PGVectorStore.initialize(embeddings, {
      pool: pool,
      tableName: "anvisa_protocols",
    });

    // 2. Configurar o Retriever (Busca os 3 trechos mais relevantes)
    const retriever = vectorStore.asRetriever({ k: 3 });

    // 3. Prompt de Segurança Estrita Farmacêutica
    const systemPrompt = 
      "Você é o assistente técnico de contingência da Indústria Farmacêutica.\n" +
      "Use ESTRITAMENTE os seguintes trechos de contexto dos manuais internos e da ANVISA para responder.\n" +
      "Se a resposta não estiver clara ou não existir no contexto, responda exatamente: 'Instrução não localizada nos documentos oficiais. Encaminhando para o comitê de crise.'\n" +
      "Nunca invente dosagens, prazos ou procedimentos.\n\n" +
      "Contexto encontrado nos documentos:\n{context}";

    const prompt = ChatPromptTemplate.fromMessages([
      ["system", systemPrompt],
      ["human", "{input}"],
    ]);

    // 4. Montar as "Correntes" (Chains) do LangChain e o LLM
    const llm = new ChatOpenAI({ 
      openAIApiKey: process.env.OPENAI_API_KEY,
      modelName: "gpt-4o-mini", 
      temperature: 0 
    });
    
    const combineDocsChain = await createStuffDocumentsChain({ llm, prompt });
    const retrievalChain = await createRetrievalChain({ retriever, combineDocsChain });

    // 5. Executar a busca e a geração
    const response = await retrievalChain.invoke({ input: question });

    // 6. Formatar as fontes (Rastreabilidade para o Pitch)
    const sources = response.context.map((doc: any) => ({
      file: doc.metadata.source || "Documento Desconhecido",
      page: doc.metadata.loc?.pageNumber || "N/A"
    }));

    res.status(200).json({
      answer: response.answer,
      sources: sources
    });

  } catch (error: any) {
    console.error("Erro no motor RAG:", error);
    res.status(500).json({ error: "Falha na comunicação com o LLM ou Banco Vetorial." });
  }
});

app.listen(PORT, () => {
  console.log(` AI Gateway (RAG Motor) rodando na porta ${PORT}`);
});