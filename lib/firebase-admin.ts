import "server-only";
import * as admin from "firebase-admin";

interface FirebaseAdminConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

function formatPrivateKey(key: string) {
  // Handles cases where the key might be one long line or properly formatted with \n
  return key.replace(/\\n/g, "\n");
}

export function createFirebaseAdminApp() {
  if (admin.apps.length > 0) {
    return admin.app();
  }

  const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;

  if (!serviceAccountKey) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_KEY is not defined in environment variables.");
  }

  let serviceAccount: FirebaseAdminConfig;
  
  try {
    const rawConfig = JSON.parse(serviceAccountKey);
    
    // Suporte tanto para o JSON padrão do Google (snake_case) quanto para config manual (camelCase)
    serviceAccount = {
      projectId: rawConfig.project_id || rawConfig.projectId,
      clientEmail: rawConfig.client_email || rawConfig.clientEmail,
      privateKey: rawConfig.private_key || rawConfig.privateKey,
    };

    if (!serviceAccount.projectId || !serviceAccount.clientEmail || !serviceAccount.privateKey) {
      throw new Error("Campos obrigatórios ausentes no JSON da FIREBASE_SERVICE_ACCOUNT_KEY.");
    }

  } catch (e) {
    console.error("Firebase Admin Init Error:", e);
    throw new Error("Falha ao ler FIREBASE_SERVICE_ACCOUNT_KEY. Certifique-se de que é o JSON completo.");
  }

  return admin.initializeApp({
    credential: admin.credential.cert({
      projectId: serviceAccount.projectId,
      clientEmail: serviceAccount.clientEmail,
      privateKey: formatPrivateKey(serviceAccount.privateKey),
    }),
  });
}

export const adminDb = () => {
  createFirebaseAdminApp();
  return admin.firestore();
};

export const adminAuth = () => {
  createFirebaseAdminApp();
  return admin.auth();
};