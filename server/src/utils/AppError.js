export default class AppError extends Error {
    constructor(message, status = 400, extra = {}) {
        super(message);
        this.status = status;
        if (extra.errors) this.errors = extra.errors; // [{ field, message }]
    }
}