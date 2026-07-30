import "./styles/main.css";
import { bootstrap } from "./app/bootstrap.ts";

document.documentElement.dataset["buildMode"] = __TD_TEST_BUILD__ ? "test" : "production";
bootstrap(window, document);
