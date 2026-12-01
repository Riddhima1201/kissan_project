import "dotenv/config";
import express from "express";
import app from "./app.js";

const port = Number(process.env.PORT || 3001);

app.use(express.static("dist"));
app.listen(port, () => {
  console.log(`KisanVoice API listening on http://localhost:${port}`);
});
