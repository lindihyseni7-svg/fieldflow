import * as SecureStore from "expo-secure-store";

/** The keychain of iOS or the keystore of Android. */
export const readToken = () => SecureStore.getItemAsync("token");
export const writeToken = (token: string | null) => token === null ? SecureStore.deleteItemAsync("token") : SecureStore.setItemAsync("token", token);
