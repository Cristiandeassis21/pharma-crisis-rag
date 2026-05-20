# PharmaCrisis - Sistema Inteligente de Gestão de Crise e Contingência RAG

O **PharmaCrisis** é um ecossistema corporativo de microsserviços projetado para automatizar e auditar tomadas de decisão em comitês de crise farmacêutica. O sistema utiliza a arquitetura de **Retrieval-Augmented Generation (RAG)** para extrair respostas blindadas e sem alucinações diretamente de resoluções da ANVISA, Manuais Técnicos e Procedimentos Operacionais Padrão (POPs) internos.

## 🛠️ Arquitetura da Solução e Tecnologias

O sistema é totalmente modularizado, distribuído em **5 containers Docker** que rodam uma stack unificada em **TypeScript/Node.js**:

* **Frontend (Porta 8003):** Interface executiva construída em Vanilla JS com painel de métricas analíticas (BI), chat inteligente e controle total da trilha de auditoria.
* **Backend API (Porta 8000):** Orquestrador em Express que gerencia as regras de negócio e dita a governança transacional.
* **AI Gateway (Porta 8001):** Motor cognitivo equipado com **LangChain** e API da **OpenAI** para segmentação de documentos e inferência semântica.
* **PostgreSQL Relacional (Porta 5432):** Banco estruturado encarregado do armazenamento de logs e governança do CRUD.
* **Postgres + pgvector (Porta 5433):** Banco de dados vetorial focado no armazenamento de embeddings de alta densidade (`text-embedding-3-small`).

## 🚀 Como Executar o Projeto

### Pré-requisitos
* Docker e Docker Compose instalados na máquina.
* Chave de API ativa da OpenAI.

### Instalação e Subida do Barramento

1. Clone o repositório para sua máquina local.
2. Na raiz do projeto, copie o arquivo `.env.example` para um novo arquivo chamado `.env`:
```bash
cp .env.example .env
```
3. Abra o arquivo `.env` recém-criado e insira sua `OPENAI_API_KEY` real.
4. Inicie o ecossistema multi-container do Docker:
```bash
docker-compose up -d --build
```

### Alimentando o Banco Vetorial (Ingestão Automática)

1. Insira os Manuais Técnicos, POPs e as Resoluções da ANVISA em formato `.pdf` dentro da pasta `./ai-gateway/docs/`.
2. Dispare o gatilho do script de vetorização automatizada em lote para que a IA leia e salve os dados no banco vetorial:
```bash
docker exec -it pharma_ai_gateway npx ts-node src/ingest.ts
```
3. Aguarde a mensagem de confirmação de sucesso no terminal informando a quantidade de blocos salvos.
4. Acesse a aplicação completa através do seu navegador de internet no endereço: `http://localhost:8003`

## 📊 Recursos Implementados

* **RAG com Rastreabilidade Total:** Respostas semânticas baseadas estritamente em contextos reais com citação de páginas e arquivos de origem (blindagem contra alucinações).
* **Trilha de Auditoria (CRUD Completo):** Histórico gerenciável armazenado no Postgres relacional com capacidade de leitura, deleção física e atualização de status regulatório (Pendente/Resolvido).
* **Painel de Métricas Analíticas (BI):** Cards de indicadores reativos na interface que calculam volumetria e status das crises em tempo real.
* **Exportação Corporativa:** Download imediato de relatórios executivos de auditoria compilados em formato CSV nativo compatível com o Microsoft Excel.
* **Ambiente com Live Reload:** Sincronização dinâmica de volumes de código ativos para desenvolvimento em tempo real sem a necessidade de novos builds do Docker.