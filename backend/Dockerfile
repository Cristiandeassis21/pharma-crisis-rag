FROM node:20-alpine

WORKDIR /app

# Copia os arquivos de configuração de dependências
COPY package*.json tsconfig.json ./

# Instala todas as dependências (incluindo as de desenvolvimento)
RUN npm install --legacy-peer-deps

# O código será montado via volume, mas copiamos por garantia de boa prática
COPY . .

EXPOSE 8000

# Roda o script de desenvolvimento com live-reload
CMD ["npm", "run", "dev"]