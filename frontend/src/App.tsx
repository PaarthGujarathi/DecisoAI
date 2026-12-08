import AppRouter from "./router/AppRouter";
import { DatasetProvider } from "./context/DatasetContext";
import { ToastProvider } from "./context/ToastContext";
import { ThemeProvider } from "./context/ThemeContext";
import "./index.css";

function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <DatasetProvider>
          <AppRouter />
        </DatasetProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;