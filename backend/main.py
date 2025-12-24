from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import os

app = FastAPI()

# Path to the build directory of the React app
build_dir = os.path.join(os.path.dirname(__file__), "..", "frontend", "build")

@app.get("/app")
async def app_page():
    return FileResponse(os.path.join(build_dir, "index.html"))

@app.get("/how-to")
async def how_to_page():
    return FileResponse(os.path.join(build_dir, "index.html"))

# This needs to be the last route, to catch all other paths
@app.get("/{full_path:path}")
async def catch_all(full_path: str):
    # Check if the file exists in the static directory
    file_path = os.path.join(build_dir, full_path)
    if os.path.isfile(file_path):
        return FileResponse(file_path)
    # If the file doesn't exist, serve the index.html for client-side routing
    return FileResponse(os.path.join(build_dir, "index.html"))

# The static files are mounted at the root
app.mount("/", StaticFiles(directory=build_dir, html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.g0", port=8000)
