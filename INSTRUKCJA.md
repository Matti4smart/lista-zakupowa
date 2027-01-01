# Lista zakupowa: uruchomienie krok po kroku

Bez kroków 2 i 3 aplikacja też działa, ale tylko na jednym urządzeniu.

## 1. Strona na GitHub Pages (jak Magazyn i Ludzie)

1. github.com > New repository > nazwa `lista-zakupowa` > Public > Create.
2. „uploading an existing file” > przeciągnij wszystko z rozpakowanego folderu, razem z folderami `icons` i `fonts` > Commit changes.
3. Settings > Pages > Source: Deploy from a branch > `main`, `/ (root)` > Save.
4. Po chwili aplikacja działa pod `https://TWOJ-LOGIN.github.io/lista-zakupowa/`.

Własny adres, np. `zakupy.perfecteye.pl`: u dostawcy domeny dodaj rekord CNAME `zakupy` > `TWOJ-LOGIN.github.io`, potem wpisz domenę w Settings > Pages > Custom domain i zaznacz Enforce HTTPS. Zdecyduj o adresie przed wysłaniem zaproszenia, bo po zmianie adresu każde urządzenie trzeba połączyć od nowa.

## 2. Wspólna lista w Arkuszu Google

1. script.google.com > Nowy projekt.
2. Skasuj to, co tam jest, wklej całą zawartość `Code.gs`, zapisz. Arkusz „Koszyk - lista zakupów” utworzy się sam na Dysku.
3. U góry wybierz funkcję `ustaw` > Uruchom > zgódź się na dostęp. W dzienniku pojawi się `KLUCZ: …`. Skopiuj go.
4. Wdróż > Nowe wdrożenie > typ: Aplikacja internetowa. „Wykonaj jako”: Ja. „Kto ma dostęp”: Każdy. Wdróż i skopiuj adres kończący się na `/exec`.
5. W aplikacji: Ustawienia (ikona suwaków) > Wspólna lista > wklej adres i klucz > Połącz.

## 3. Drugi telefon i komputer

1. W aplikacji: Udostępnij > Wyślij zaproszenie.
2. Żona otwiera link w Chrome (na iPhonie w Safari) i naciska „Dołącz”. Ten sam link otwórz u siebie na komputerze.
3. Instalacja na Androidzie: Ustawienia w aplikacji > Zainstaluj na tym urządzeniu.

### iPhone (np. iPhone 16)

1. W wiadomości przytrzymaj link z zaproszeniem i wybierz Kopiuj. Przyda się w kroku 5.
2. Otwórz Safari (nie przeglądarkę wewnątrz Messengera czy WhatsAppa) i wejdź na `zakupy.perfecteye.pl`.
3. Stuknij trzy kropki obok paska adresu > Udostępnij > Do ekranu początkowego. Na starszym iOS ikona Udostępnij (kwadrat ze strzałką) jest od razu na dolnym pasku.
4. Zostaw włączone otwieranie jako aplikacja internetowa, nazwa „Lista zakupowa” > Dodaj.
5. Otwórz aplikację z nowej ikony > Ustawienia (suwaki u góry po prawej) > wklej link w pole „Link z zaproszeniem” > Dołącz do wspólnej listy.

Krok 5 robi się w zainstalowanej aplikacji, nie w Safari: na iPhonie mają one osobną pamięć.

Link z zaproszeniem działa jak klucz do domu: kto go ma, widzi i zmienia listę. Gdyby wyciekł, uruchom w Apps Script funkcję `nowyKlucz` i połącz urządzenia ponownie.

## Późniejsze zmiany

Po podmianie plików na GitHubie aplikacja pobiera nową wersję w tle i pokazuje ją przy drugim otwarciu. Po zmianie `Code.gs`: Wdróż > Zarządzaj wdrożeniami > ołówek > Nowa wersja (adres zostaje ten sam).
