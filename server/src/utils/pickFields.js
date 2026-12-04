export const pickFields = (source, allowed) => {
    const body = source && typeof source === "object" && !Array.isArray(source) ? source : {};
    return Object.fromEntries(
        allowed.filter((field) => Object.hasOwn(body, field)).map((field) => [field, body[field]])
    );
};