import "./no-direct-connections"; // First, so that nothing can keep the feature
import { showPage } from "../ui/page";

const place = document.getElementById("app");
if (!place) throw new Error("The page has no place for the game");
showPage(place);
