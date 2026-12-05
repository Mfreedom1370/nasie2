package ir.nasie.offline;
import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.io.IOException;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import java.nio.charset.StandardCharsets;

final class EmployeeOwnerConfig {
 private static final String ALIAS="nasie_employee_owner_config_v1";
 private static SecretKey key(boolean create)throws Exception{
  KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
  KeyStore.Entry entry=ks.getEntry(ALIAS,null);
  if(entry instanceof KeyStore.SecretKeyEntry)return ((KeyStore.SecretKeyEntry)entry).getSecretKey();
  if(!create)throw new IOException("missing key");
  KeyGenerator g=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
  g.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
    .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
    .setRandomizedEncryptionRequired(true).build());
  return g.generateKey();
 }
 static synchronized String read(Context context)throws Exception{
  String encoded=context.getSharedPreferences(ALIAS,Context.MODE_PRIVATE).getString("cipher",null);
  if(encoded==null)return "";
  String[] parts=encoded.split(":",2);if(parts.length!=2)throw new IOException("invalid format");
  byte[] iv=Base64.decode(parts[0],Base64.NO_WRAP);
  Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
  cipher.init(Cipher.DECRYPT_MODE,key(false),new GCMParameterSpec(128,iv));
  return new String(cipher.doFinal(Base64.decode(parts[1],Base64.NO_WRAP)),StandardCharsets.UTF_8);
 }
 static synchronized boolean write(Context context,String value)throws Exception{
  if(value==null||value.length()>512)return false;
  android.content.SharedPreferences.Editor editor=context.getSharedPreferences(ALIAS,Context.MODE_PRIVATE).edit();
  if(value.isEmpty())return editor.remove("cipher").commit();
  Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");cipher.init(Cipher.ENCRYPT_MODE,key(true));
  String saved=Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP)+":"+Base64.encodeToString(
    cipher.doFinal(value.getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP);
  return editor.putString("cipher",saved).commit();
 }
}