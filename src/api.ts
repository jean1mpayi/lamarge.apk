import axios from "axios";
import { Platform } from "react-native";

const apiBaseUrl =
  Platform.OS === "web"
    ? "http://localhost:8000/api/"
    : process.env.EXPO_PUBLIC_API_URL;

const api = axios.create({
  baseURL: apiBaseUrl,
});

export default api;
