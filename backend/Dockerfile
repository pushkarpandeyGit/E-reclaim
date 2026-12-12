# What this file does in E-Reclaim:
# Recipe to build the Python image shared by BOTH the 'api' and 'worker' containers.
# (Note: in Dockerfiles, '#' comments sit on their own lines so Docker doesn't read them as paths!)

# Start from a slim Linux + Python 3.11 base image (keeps disk usage small)
FROM python:3.11-slim

# Create and switch into /app inside the container
WORKDIR /app

# Copy only requirements.txt first (Docker caches pip install unless packages change!)
COPY requirements.txt .

# Install Python libraries with a higher timeout/retry guard for large wheels on slow Wi-Fi
RUN pip install --no-cache-dir --default-timeout=180 --retries=5 -r requirements.txt

# Copy the rest of our backend code into /app
COPY . .

# Document that the API listens on port 8000
EXPOSE 8000

# Start FastAPI on 0.0.0.0 (so Windows browser can reach it) with --reload for live edits
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
