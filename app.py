from flask import Flask, request, jsonify, render_template
import pandas as pd
import os

from langchain_community.document_loaders import DataFrameLoader
from langchain_community.vectorstores import FAISS
from langchain_community.embeddings import OllamaEmbeddings
from langchain.chains import RetrievalQA
from langchain_community.llms import Ollama

app = Flask(__name__)

# Globals
vectorstore = None
qa_chain = None

# Paths
VECTORSTORE_DIR = "vectorstore"
os.makedirs(VECTORSTORE_DIR, exist_ok=True)


def load_vectorstore():
    """Load FAISS vectorstore from disk if it exists"""
    global vectorstore, qa_chain
    if os.path.exists(os.path.join(VECTORSTORE_DIR, "index.faiss")):
        embeddings = OllamaEmbeddings(model="nomic-embed-text")
        vectorstore = FAISS.load_local(
            VECTORSTORE_DIR,
            embeddings,
            allow_dangerous_deserialization=True
        )
        llm = Ollama(model="llama3.1:8b")
        qa_chain = RetrievalQA.from_chain_type(
            llm=llm,
            retriever=vectorstore.as_retriever(),
            chain_type="stuff"
        )


@app.route('/')
def home():
    return render_template("index.html")


# Upload Excel file and build/extend vectorstore
@app.route('/upload', methods=['POST'])
def upload_file():
    global vectorstore, qa_chain
    try:
        file = request.files.get('file')
        if not file:
            return jsonify({"error": "No file uploaded"}), 400

        filepath = os.path.join("uploads", file.filename)
        os.makedirs("uploads", exist_ok=True)
        file.save(filepath)

        # Load Excel into DataFrame
        df = pd.read_excel(filepath)
        df["combined"] = df.astype(str).agg(" | ".join, axis=1)

        # Convert rows into LangChain Documents
        loader = DataFrameLoader(df, page_content_column="combined")
        documents = loader.load()

        embeddings = OllamaEmbeddings(model="nomic-embed-text")

        # If vectorstore exists, extend it; else create new
        if vectorstore is not None:
            vectorstore.add_documents(documents)
        else:
            vectorstore = FAISS.from_documents(documents, embeddings)

        # Save updated vectorstore to disk
        vectorstore.save_local(VECTORSTORE_DIR)

        # Recreate QA chain
        llm = Ollama(model="llama3.1:8b")
        qa_chain = RetrievalQA.from_chain_type(
            llm=llm,
            retriever=vectorstore.as_retriever(),
            chain_type="stuff"
        )

        return jsonify({
            "success": True,
            "message": f"Excel uploaded & indexed successfully ({len(df)} rows added)",
        })
    except Exception as e:
        return jsonify({"error": f"Upload failed: {str(e)}"}), 500


# Query endpoint
@app.route('/query', methods=['POST'])
def query_model():
    global qa_chain
    try:
        data = request.get_json()
        user_query = data.get("query", "")

        if not user_query:
            return jsonify({"error": "Query missing"}), 400
        if qa_chain is None:
            return jsonify({"error": "No Excel data indexed yet"}), 400

        # Run query with retrieval
        answer = qa_chain.run(user_query)

        if not answer or not answer.strip():
            return jsonify({"error": "No relevant data found"}), 404

        return jsonify({"success": True, "reply": answer})
    except Exception as e:
        return jsonify({"error": f"Query failed: {str(e)}"}), 500


# New endpoint: General LLM query
@app.route('/llm_query', methods=['POST'])
def llm_query():
    try:
        data = request.get_json()
        user_query = data.get("query", "")

        if not user_query:
            return jsonify({"error": "Query missing"}), 400

        llm = Ollama(model="llama3.1:8b")
        answer = llm.invoke(user_query)

        if not answer or not str(answer).strip():
            return jsonify({"error": "No reply from LLM"}), 500

        return jsonify({"success": True, "reply": str(answer)})
    except Exception as e:
        return jsonify({"error": f"LLM query failed: {str(e)}"}), 500



if __name__ == '__main__':
    load_vectorstore()  # load previous FAISS index if available
    app.run(port=5000, debug=True)
