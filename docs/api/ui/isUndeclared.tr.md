`isUndeclared(value)`, hata ayıklayıcının gösterdiği bir değer hakkında tek bir soruyu yanıtlar: bu ad **tanımı
çalışmadan önce mi okundu**? Hata ayıklayıcının sakladığı özel "henüz tanımsız" işareti için `true`, geri kalan her şey
için (`undefined` dahil) `false` döndürür.

## Ne zaman kullanılır

Kendi Kapsam (Scope) ya da İzlenenler (Watch) panelinde, `accessorKind` ile birlikte, kafa karıştıran bir değer yerine
anlaşılır bir not yazmak için kullan. Yerleşik `Debugger` paneli bu adları `‹not yet defined›` olarak gösterir.

Uygulama kodunda gerekmez. Yalnızca kaydedilmiş bir adımın değerlerini kendin gezdiğinde işine yarar.

## Nasıl çalışır

JavaScript'te "geçici ölü bölge" (temporal dead zone) vardır: bir `let` ya da `const` bloğun başından itibaren vardır,
ama tanımlandığı satırdan önce okunursa hata fırlatır. Hata ayıklayıcı bir adımı kaydederken kapsamdaki her adı okur;
tanımı henüz çalışmamış bir ad okunamaz, bu yüzden değer yerine özel bir işaret (benzersiz bir symbol) saklanır.
`isUndeclared` bir değeri bu işaretle karşılaştırır.

`undefined` bu yüzden **bildirilmez**: `let x;` çalışmıştır ve `x` gerçekten `undefined`'dır. Yalnızca henüz
okunamayan ad sayılır.

Oturumun kapsam yardımcısı (`session.scope()`) bu adları zaten dışarıda bırakır; işaret yalnızca
`StepView.scopes[i].values` değerlerini doğrudan okuduğunda karşına çıkar.

## Parametreler

- `v` (`unknown`): bir adımın kapsamlarından alınmış değer.

## Dönüş değeri

`boolean`: yalnızca "henüz tanımsız" işareti için `true`.

## Örnek

```tsx
import { isUndeclared, createDebugSession } from "march/ui";

const session = createDebugSession();

// List the names of the step shown that are declared later in their block.
function notYetDefined(): string[] {
  const step = session.shown();
  if (!step) return [];
  return step.scopes.flatMap((group) =>
    Object.entries(group.values).filter(([, v]) => isUndeclared(v)).map(([name]) => name));
}
```

## Sık yapılan hatalar

- `undefined`'ı "tanımsız ad" saymak. İkisi farklıdır: yalnızca işaret, tanımın henüz çalışmadığını söyler.
- İşareti `String(value)` ya da `JSON.stringify` ile yazdırmak: symbol orada işe yaramaz. Önce `isUndeclared` ile
  kontrol et, sonra kendi metnini göster.
