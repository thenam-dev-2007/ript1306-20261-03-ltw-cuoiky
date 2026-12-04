import mongoose from "mongoose";

const connect = async () => {
    if (!process.env.MONGODB_URI) {
        throw new Error("Missing MONGODB_URI environment variable");
    }
    await mongoose.connect(process.env.MONGODB_URI); // lỗi thì ném ra, startServer sẽ log và exit(1)
    console.log("Kết nối Database thành công!");
};

export default connect;