FROM php:8.2-apache

# Installiere mysqli-Erweiterung für MySQL-Verbindung
RUN docker-php-ext-install mysqli

# Kopiere die Webseite (Build-Context ist die Repo-Wurzel, siehe compose/docker-compose.yml)
COPY Raspberry/web/audiodaten.php /var/www/html/
COPY Raspberry/web/plcdaten.php /var/www/html/
COPY Raspberry/web/index.html /var/www/html/
COPY Raspberry/web/projektweg.html /var/www/html/
COPY Raspberry/web/kapitel.html /var/www/html/
COPY Raspberry/web/quiz.html /var/www/html/
COPY Raspberry/web/glossar.html /var/www/html/
COPY Raspberry/web/werkzeuge.html /var/www/html/
COPY Raspberry/web/anlage-zwilling.html /var/www/html/
COPY Raspberry/web/anlage-zwilling-3d.html /var/www/html/
COPY Raspberry/web/reise-eines-messwerts.html /var/www/html/
COPY Raspberry/web/plc_daten.csv /var/www/html/
COPY Raspberry/web/index.css /var/www/html/index.css
COPY Raspberry/web/index.js /var/www/html/index.js
COPY Raspberry/web/content-loader.js /var/www/html/content-loader.js
COPY Raspberry/web/farbschema.js /var/www/html/farbschema.js
COPY Raspberry/web/glossar.js /var/www/html/glossar.js
COPY Raspberry/web/crispdm-start.js /var/www/html/crispdm-start.js
COPY Raspberry/web/projektweg.js /var/www/html/projektweg.js
COPY Raspberry/web/kapitel.js /var/www/html/kapitel.js
COPY Raspberry/web/content /var/www/html/content
COPY Raspberry/web/vendor /var/www/html/vendor
COPY Raspberry/web/Lernsimulationen /var/www/html/Lernsimulationen
# n8n-Vorlagen der Agenten, für den Reiter "Agenten-Graphen" auf der Werkzeuge-Seite
COPY Raspberry/n8n/vorlagen /var/www/html/n8n-vorlagen
# OPC-UA-Exporte zum Herunterladen, verlinkt in der Signaldokumentation (Kapitel D)
COPY UAExpertExport/*.txt UAExpertExport/*.md UAExpertExport/*.sql /var/www/html/UAExpertExport/
COPY Raspberry/web/arduino_q.png /var/www/html/arduino_q.png
COPY Raspberry/web/datenbank_akustik.png /var/www/html/datenbank_akustik.png
COPY Raspberry/web/datenbank_plc.png /var/www/html/datenbank_plc.png
COPY Raspberry/web/schullogo.png /var/www/html/schullogo.png
COPY Raspberry/web/krake_klein.png /var/www/html/krake_klein.png
COPY Raspberry/web/uebersicht.jpg /var/www/html/uebersicht.jpg
COPY Raspberry/web/api /var/www/html/api
COPY Raspberry/web/includes /var/www/html/includes

# Browser sollen nach einem Update nicht die alte Seite aus dem Cache zeigen
COPY Raspberry/web/apache-cache.conf /etc/apache2/conf-available/datenkrake-cache.conf
RUN a2enmod headers && a2enconf datenkrake-cache

# datenkrake.local soll standardmäßig den Leitstand ausliefern.
RUN printf "DirectoryIndex index.html audiodaten.php\n" > /etc/apache2/conf-available/datenkrake.conf \
 && a2enconf datenkrake

# Setze Berechtigungen
RUN chown -R www-data:www-data /var/www/html