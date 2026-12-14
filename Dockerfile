# Build do site (as chaves VITE_* entram no código na hora do build: precisam chegar como build args)
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_VAPID_PUBLIC_KEY
RUN npm run build

# Servidor estático
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY cabecalhos.conf /etc/nginx/cabecalhos.conf
COPY --from=build /app/dist /usr/share/nginx/html
# configuração com erro quebra o build, e o site no ar continua o antigo
RUN nginx -t
EXPOSE 80
