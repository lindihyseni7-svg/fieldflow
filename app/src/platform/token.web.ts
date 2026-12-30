export const readToken = async () => localStorage.getItem("token");
export const writeToken = async (token: string | null) => { if (token === null) localStorage.removeItem("token"); else localStorage.setItem("token", token); };
