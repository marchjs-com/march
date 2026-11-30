`GitError`, `march/git` içinde git'e özgü bir şey ters gittiğinde her işlemin fırlattığı hatadır: çakışmada duran bir
birleştirme, sunucunun reddettiği bir push, eksik oturum açma, olmayan bir depo. `Error`'dan türer ve üzerinde karar
verebileceğin bir `code` ekler; böylece arayüzün mesaj yazdırmak yerine tepki verebilir (çakışma görünümünü açar, belirteç
(token) ister).

## Ne zaman kullanılır

`Repo` metotlarının, `clone`, `fetchRemote`, `pull`, `push`, `listRemote` ve GitHub yardımcılarının çağrılarını
sararken yakala. Kararı `err.code` ile ver; `err.message`'ı ayrıştırma (metin insanlar içindir ve değişebilir).
Git ile ilgisiz hatalar (kapanan sekme, dosya sisteminin kota hatası) olduğu gibi fırlatılır; `inflate` bozuk veri için
düz `Error` fırlatır; bu yüzden önce `instanceof GitError` kontrol et.

## Nasıl çalışır

`new GitError(code, message, data?)`, `name`'i `"GitError"` yapar, `code`'u ve koda göre anlamı değişen isteğe bağlı bir
`data` yükünü ayarlar. Kodlar:

- `"notfound"`: depo, ref, uzak (remote), yol ya da nesne yok (`data` boş).
- `"type"`: bir nesnenin türü işlemin beklediğinden farklı.
- `"conflict"`: hazırlanmış çakışmalar commit'i engelliyor; `data` çakışan yolların listesi.
- `"dirty"`: yerel değişiklikler bir checkout, birleştirme ya da stash uygulaması tarafından ezilecekti; `data` genellikle
  engelleyen yolların listesidir. Commit'le, stash'le ya da seçenek varsa `force` ver.
- `"exists"`: depo (ya da dal, etiket) zaten var.
- `"auth"`: uzak sunucu ya da GitHub kimlik bilgilerini reddetti ya da hiç verilmedi (`auth` geri çağrısı bir şey
  döndürmedi).
- `"network"`: uzak sunucuya ulaşılamadı ya da beklenmedik bir cevap verdi.
- `"rejected"`: push reddedildi: uzakta senin olmayan commit'ler var (`data: { ref }`) ya da bir kanca (hook) reddetti.
- `"nothing"`: commit'lenecek bir şey yok.
- `"state"`: işlem deponun durumuna uymuyor (dal gereken yerde ayrık HEAD, devam ettirilecek işlem yok).
- `"invalid"`: hatalı argümanlar: boş commit mesajı, ayarlanmamış yazar, desteklenmeyen sunucu özelliği.

## Örnek

```ts
import { GitError, push } from "march/git";

try {
  await push(repo, { auth });
} catch (e) {
  if (!(e instanceof GitError)) throw e;
  switch (e.code) {
    case "rejected": toast("The remote has newer commits: pull first."); break;
    case "auth": openSignIn(); break;
    case "network": toast("You seem to be offline."); break;
    default: toast(e.message);
  }
}
```

## Sık yapılan hatalar

- `e.message` metnine göre eşleştirmek. `e.code` kullan.
- `"dirty"` ve `"conflict"` hatalarının `data` içinde yol taşıdığını unutmak: kullanıcı hangi dosyaların engellediğini
  görsün diye göster.
- Her şeyi yakalayıp yutmak: kendi `signal`'inden gelen `AbortError` bir `GitError` değildir ve git hatası diye
  raporlanmamalıdır.
