FROM node:22-slim AS build
WORKDIR /app
COPY package*.json ./
# postinstall이 prisma generate를 돌리므로 스키마를 먼저 복사
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
EXPOSE 4000
USER node
CMD ["node", "dist/main"]
