import { useEffect, useState } from "react";
import axiosInstance from "./api/axios";

function App() {
    const [status, setStatus] = useState("Connecting...");

    useEffect(() => {
        const checkServer = async () => {
            try {
                const response = await axiosInstance.get("/health");

                console.log(response.data);

                setStatus(response.data.message);
            } catch (error) {
                console.error(error);

                setStatus("Server connection failed");
            }
        };

        checkServer();
    }, []);

    return (
        <div>
            <h1>Second Brain</h1>
            <p>{status}</p>
        </div>
    );
}

export default App;