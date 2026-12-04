# What this file does in E-Reclaim:
# Recipe to build the React + Vite frontend container ('web' service).
# (Comments sit on their own lines so Docker doesn't mistake them for paths/commands.)

# Lightweight Node.js 20 on Alpine Linux (~150MB)
FROM node:20-alpine

# Put all frontend files inside /app in the container
WORKDIR /app

# Copy package.json first so npm install stays cached unless dependencies change
COPY package*.json ./

# Install React & Vite libraries inside the container
RUN npm install

# Copy the rest of our frontend source code
COPY . .

# Document Vite's dev server port
EXPOSE 5173

# Run Vite dev server
CMD ["npm", "run", "dev"]
