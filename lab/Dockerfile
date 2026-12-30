FROM node:24-slim
RUN apt-get update && apt-get install -y --no-install-recommends chromium fonts-liberation fonts-noto-color-emoji && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --omit=optional
COPY *.js ./
RUN useradd -r -m lab
USER lab
ENV HOST=0.0.0.0 PORT=8100 CHROME_PATH=/usr/bin/chromium CHROME_NO_SANDBOX=1
EXPOSE 8100
CMD ["node", "server.js"]
