import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { OpenAIEmbeddings } from "@langchain/openai";
import { PGVectorStore } from "@langchain/pgvector";
import { Pool } from "pg";
import * as fs from "fs";
import * as path from "path";

// Configuração do Banco Vetorial
const pool = new Pool({
  connectionString: process.env.VECTOR_DB_URL,
});

async function runIngestion() {
  console.log("🚀 Iniciando ingestão automática da pasta de documentos...");

  const docsDir = "./docs";

  try {
    // 1. Verificar se a pasta existe
    if (!fs.existsSync(docsDir)) {
      console.error(`❌ Erro: A pasta '${docsDir}' não existe na raiz do ai-gateway.`);
      process.exit(1);
    }

    // 2. Ler todos os arquivos da pasta e filtrar apenas os que terminam com .pdf
    const files = fs.readdirSync(docsDir).filter(file => file.toLowerCase().endsWith(".pdf"));

    if (files.length === 0) {
      console.log("⚠️ Nenhum arquivo PDF encontrado na pasta ./docs. Adicione arquivos lá antes de rodar.");
      process.exit(0);
    }

    console.log(`📂 Encontrados ${files.length} arquivo(s) PDF para processar.`);

    // Configuração do fatiador de texto
    const textSplitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 200,
    });

    // Array que vai acumular os pedaços (splits) de TODOS os PDFs
    let allSplits: any[] = [];

    // 3. Loop por cada arquivo encontrado
    for (const file of files) {
      const filePath = path.join(docsDir, file);
      console.log(`📄 Lendo e fatiando: ${file}...`);

      const loader = new PDFLoader(filePath);
      const docs = await loader.load();

      const splits = await textSplitter.splitDocuments(docs);
      console.log(`   └─ Gerados ${splits.length} blocos de texto deste arquivo.`);

      // Junta os splits desse arquivo com o grande bolo acumulado
      allSplits = allSplits.concat(splits);
    }

    console.log(`\n🧠 Total acumulado de todos os arquivos: ${allSplits.length} blocos de texto.`);
    console.log("✨ Inicializando embeddings da OpenAI...");

    // 4. Configurar os embeddings e banco de dados vetorial
    const embeddings = new OpenAIEmbeddings({ 
      openAIApiKey: process.env.OPENAI_API_KEY,
      modelName: "text-embedding-3-small"
    });

    // Inicialização unificada com a estrutura customizada das colunas
    const vectorStore = await PGVectorStore.initialize(embeddings, {
      pool: pool,
      tableName: "anvisa_protocols",
      columns: {
        idColumnName: "id",
        vectorColumnName: "embedding",
        contentColumnName: "text",
        metadataColumnName: "metadata",
      },
    });

    console.log("💾 Salvando todos os vetores no pgvector de uma vez (isso pode levar alguns segundos)...");
    await vectorStore.addDocuments(allSplits);

    console.log("✅ Ingestão concluída! Todos os arquivos foram processados e salvos com sucesso.");
    process.exit(0);

  } catch (error) {
    console.error("❌ Erro crítico durante a ingestão automática:", error);
    process.exit(1);
  }
}

runIngestion();