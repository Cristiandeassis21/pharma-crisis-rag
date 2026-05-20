import express, { Request, Response } from 'express';
import cors from 'cors';
import { Pool } from 'pg';
import axios from 'axios';

const app = express();
const PORT = process.env.PORT || 8000;

app.use(cors());
app.use(express.json());

// 1. Conexão com o Postgres Relacional (Logs de Auditoria)
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Inicialização da tabela com suporte a migração automática (Auto-healing)
const initDb = async () => {
  const query = `
    CREATE TABLE IF NOT EXISTS interaction_logs (
      id SERIAL PRIMARY KEY,
      user_id VARCHAR(50) NOT NULL,
      question TEXT NOT NULL,
      answer TEXT,
      sources JSONB,
      status VARCHAR(20) DEFAULT 'Pendente',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    -- Garante que a coluna status exista caso a tabela tenha sido criada antes
    ALTER TABLE interaction_logs ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'Pendente';
  `;
  await pool.query(query);
  console.log(' Tabela e colunas de auditoria verificadas com sucesso.');
};
initDb().catch(err => console.error('Erro ao inicializar banco relacional:', err));

// 2. Rota de Orquestração da Crise (Criação de Logs + Chamada de IA)
app.post('/api/ask', async (req: Request, res: Response): Promise<void> => {
  const { userId, question } = req.body;

  if (!userId || !question) {
    res.status(400).json({ error: 'Os campos userId e question são obrigatórios.' });
    return;
  }

  let logId: number | null = null;

  try {
    // PASSO A: Registrar a intenção no Postgres Relacional (Entra como 'Pendente' por padrão)
    const insertQuery = `
      INSERT INTO interaction_logs (user_id, question, status) 
      VALUES ($1, $2, 'Pendente') RETURNING id
    `;
    const dbResult = await pool.query(insertQuery, [userId, question]);
    logId = dbResult.rows[0].id;

    // PASSO B: Chamar o Barramento de IA (AI Gateway)
    console.log(`Enviando pergunta do usuário ${userId} para o AI Gateway...`);
    const aiGatewayUrl = process.env.AI_GATEWAY_URL || 'http://ai-gateway:8001';
    
    const aiResponse = await axios.post(`${aiGatewayUrl}/api/chat`, {
      question: question
    });

    const { answer, sources } = aiResponse.data;

    // PASSO C: Atualizar o Log com a resposta oficial gerada pela IA e as fontes
    const updateQuery = `
      UPDATE interaction_logs 
      SET answer = $1, sources = $2 
      WHERE id = $3
    `;
    await pool.query(updateQuery, [answer, JSON.stringify(sources), logId]);

    // PASSO D: Responder ao Frontend
    res.status(200).json({ answer, sources });

  } catch (error: any) {
    console.error('Erro no fluxo do backend:', error.message);
    
    if (logId !== null) {
      await pool.query(
        "UPDATE interaction_logs SET answer = $1, status = 'Falha' WHERE id = $2",
        ['[ERRO INTERNO DO SISTEMA DE IA] Encaminhando para contingência manual.', logId]
      ).catch(e => console.error('Erro ao salvar log de falha:', e));
    }

    res.status(500).json({
      answer: 'Instrução indisponível devido a uma falha técnica no módulo de IA. Por favor, acione o comitê de crise via telefone.',
      sources: []
    });
  }
});

// [CRUD - READ]: Listar todos os logs de auditoria
app.get('/api/logs', async (req: Request, res: Response) => {
  try {
    const result = await pool.query('SELECT * FROM interaction_logs ORDER BY created_at DESC');
    res.status(200).json(result.rows);
  } catch (error: any) {
    console.error('Erro ao buscar logs:', error.message);
    res.status(500).json({ error: 'Erro ao buscar logs de auditoria.' });
  }
});

// [CRUD - UPDATE]: Nova rota para atualizar o status do log (O "U" do CRUD)
app.put('/api/logs/:id/status', async (req: Request, res: Response) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!status) {
    res.status(400).json({ error: 'O campo status é obrigatório.' });
    return;
  }

  try {
    await pool.query('UPDATE interaction_logs SET status = $1 WHERE id = $2', [status, id]);
    res.status(200).json({ message: `Log #${id} atualizado para o status: ${status}.` });
  } catch (error: any) {
    console.error('Erro ao atualizar status do log:', error.message);
    res.status(500).json({ error: 'Erro ao atualizar status do log no banco.' });
  }
});

// [CRUD - DELETE]: Deletar um log por ID
app.delete('/api/logs/:id', async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM interaction_logs WHERE id = $1', [id]);
    res.status(200).json({ message: `Log #${id} removido com sucesso da auditoria.` });
  } catch (error: any) {
    console.error('Erro ao deletar log:', error.message);
    res.status(500).json({ error: 'Erro ao deletar o log especificado.' });
  }
});

// Healthcheck
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'OK', database: 'CONNECTED' });
  } catch (err) {
    res.status(500).json({ status: 'ERROR', database: 'DISCONNECTED' });
  }
});

app.listen(PORT, () => {
  console.log(` Backend API Rodando e monitorando na porta ${PORT}`);
});