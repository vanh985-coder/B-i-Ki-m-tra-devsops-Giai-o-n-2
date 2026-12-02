FROM node:20-alpine

WORKDIR /app

# Cài dependency trước để tận dụng cache layer
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY server.js ./

# Không chạy bằng root
USER node

EXPOSE 3000
CMD ["node", "server.js"]
