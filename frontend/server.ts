import express from 'express';
import path from 'path';

const app = express();
const PORT = process.env.PORT || 8003;

// Instrui o Express a servir a nossa tela que ficará na pasta 'public'
app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => {
  console.log(` Frontend App rodando com sucesso na porta ${PORT}`);
});