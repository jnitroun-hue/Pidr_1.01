FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG PIDR_ORIGIN=""
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build && mkdir -p .data && chown -R node:node .data .next tsconfig.json next-env.d.ts AGENTS.md
USER node
CMD ["npm","start"]
