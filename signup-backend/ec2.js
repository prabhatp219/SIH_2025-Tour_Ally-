const app = require("./server");

const PORT = process.env.PORT || 6000;

app.listen(PORT, "127.0.0.1", () => {
    console.log(`Signup backend running on port ${PORT}`);
});

