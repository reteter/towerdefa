const app = document.querySelector<HTMLElement>("#app");

if (app === null) {
  throw new Error("Application root element was not found.");
}

document.documentElement.dataset["buildMode"] = __TD_TEST_BUILD__ ? "test" : "production";
app.textContent = "Tower Defense";
