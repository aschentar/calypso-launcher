import { invoke } from "@tauri-apps/api/core";

document.body.innerHTML = `
  <main>
    <h1>Мой лаунчер</h1>
    <label>Ник <input id="username" value="Player" maxlength="16"></label>
    <label>Версия <input id="version" value="1.21.1"></label>
    <button id="play">Играть</button>
    <p id="status" role="status"></p>
  </main>
`;

const $ = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;

const button = $<HTMLButtonElement>("play");
const status = $<HTMLParagraphElement>("status");

button.addEventListener("click", async () => {
  button.disabled = true;
  status.textContent = "Скачиваю и запускаю. В первый раз это долго.";
  try {
    await invoke("play", {
      username: $<HTMLInputElement>("username").value.trim(),
      version: $<HTMLInputElement>("version").value.trim(),
    });
    status.textContent = "Игра запущена.";
  } catch (error) {
    status.textContent = `Не получилось запустить: ${error}`;
  } finally {
    button.disabled = false;
  }
});
