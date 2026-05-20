FROM node:20-alpine

WORKDIR /app

COPY package*.json tsconfig.json ./

RUN npm install --legacy-peer-deps

COPY . .

EXPOSE 8001

CMD ["npm", "run", "dev"]