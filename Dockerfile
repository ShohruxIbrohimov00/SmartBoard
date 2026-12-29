FROM python:3.12-slim
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY *.py sw.js ./
COPY web web
RUN useradd --system --uid 10001 smartboard && mkdir /data && chown smartboard /data
USER smartboard
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 BOARD_HOST=0.0.0.0 DATA_DIR=/data
VOLUME /data
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8020/health', timeout=4)"]
CMD ["python", "app.py"]
