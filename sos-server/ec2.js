const app = require("./index");

const PORT = process.env.PORT || 5000;

app.listen(PORT, "127.0.0.1", () => {
    console.log(`SOS backend running on port ${PORT}`);
});
