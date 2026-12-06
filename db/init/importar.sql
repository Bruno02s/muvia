-- Base do Muvia a partir do GTFS da ETUFOR (arquivos em /gtfs). Rodado por scripts/dados.sh.
\set QUIET on
SET client_min_messages = warning;
BEGIN;
DROP SCHEMA IF EXISTS gtfs CASCADE;
CREATE SCHEMA gtfs;
SET search_path = gtfs;

CREATE TABLE agency (agency_id text PRIMARY KEY, agency_name text, agency_url text, agency_timezone text,
  agency_lang text, agency_phone text, agency_fare_url text);
CREATE TABLE calendar (service_id text PRIMARY KEY, monday boolean, tuesday boolean, wednesday boolean,
  thursday boolean, friday boolean, saturday boolean, sunday boolean, start_date date, end_date date);
CREATE TABLE calendar_dates (service_id text, date date, exception_type int);
CREATE TABLE routes (route_id text PRIMARY KEY, agency_id text, route_short_name text, route_long_name text,
  route_desc text, route_type int, route_url text, route_color text, route_text_color text);
CREATE TABLE stops (stop_id text PRIMARY KEY, stop_code text, stop_name text, stop_desc text,
  stop_lat double precision NOT NULL, stop_lon double precision NOT NULL, zone_id text, stop_url text,
  location_type int, parent_station text, stop_timezone text, wheelchair_boarding int);
CREATE TABLE shapes (shape_id text, shape_pt_lat double precision, shape_pt_lon double precision,
  shape_pt_sequence int, shape_dist_traveled double precision);
CREATE TABLE trips (route_id text REFERENCES routes, service_id text, trip_id text PRIMARY KEY,
  trip_headsign text, trip_short_name text, direction_id int, block_id text, shape_id text,
  wheelchair_accessible int);
-- interval porque o GTFS usa horas acima de 24:00 para viagens que passam da meia-noite
CREATE TABLE stop_times (trip_id text REFERENCES trips, arrival_time interval, departure_time interval,
  stop_id text REFERENCES stops, stop_sequence int, stop_headsign text, pickup_type int, drop_off_type int,
  shape_dist_traveled double precision);

\copy agency from '/gtfs/agency.txt' with (format csv, header match)
\copy calendar from '/gtfs/calendar.txt' with (format csv, header match)
\copy calendar_dates from '/gtfs/calendar_dates.txt' with (format csv, header match)
\copy routes from '/gtfs/routes.txt' with (format csv, header match)
\copy stops from '/gtfs/stops.txt' with (format csv, header match)
\copy shapes from '/gtfs/shapes.txt' with (format csv, header match)
\copy trips from '/gtfs/trips.txt' with (format csv, header match)
\copy stop_times from '/gtfs/stop_times.txt' with (format csv, header match)

CREATE INDEX ON stop_times (trip_id, stop_sequence);
CREATE INDEX ON stop_times (stop_id);
CREATE INDEX ON shapes (shape_id, shape_pt_sequence);

-- Itinerário: para cada linha e trajeto (ida/volta), a viagem com mais paradas, em ordem.
CREATE MATERIALIZED VIEW linha_paradas AS
WITH contagem AS (
  SELECT t.route_id, t.shape_id, t.trip_id, count(*) AS n
  FROM trips t JOIN stop_times st USING (trip_id) GROUP BY t.route_id, t.shape_id, t.trip_id
), modelo AS (
  SELECT DISTINCT ON (route_id, shape_id) route_id, shape_id, trip_id
  FROM contagem ORDER BY route_id, shape_id, n DESC, trip_id
)
SELECT r.route_id, r.route_short_name AS numero, r.route_long_name AS linha, m.shape_id AS trajeto,
       st.stop_sequence AS ordem, s.stop_id, s.stop_name AS parada, s.stop_lat AS lat, s.stop_lon AS lon
FROM modelo m JOIN routes r USING (route_id) JOIN stop_times st USING (trip_id) JOIN stops s USING (stop_id);
CREATE INDEX ON linha_paradas (stop_id);
CREATE INDEX ON linha_paradas (route_id, trajeto, ordem);

-- RF-02: paradas num raio (metros) de uma posição, pela fórmula de Haversine.
CREATE FUNCTION paradas_proximas(p_lat double precision, p_lon double precision, p_raio_m double precision)
RETURNS TABLE (stop_id text, parada text, lat double precision, lon double precision, distancia_m double precision)
LANGUAGE sql STABLE AS $$
  SELECT * FROM (
    SELECT s.stop_id, s.stop_name, s.stop_lat, s.stop_lon,
           2 * 6371000 * asin(sqrt(
             sin(radians(s.stop_lat - p_lat) / 2) ^ 2 +
             cos(radians(p_lat)) * cos(radians(s.stop_lat)) * sin(radians(s.stop_lon - p_lon) / 2) ^ 2)) AS d
    FROM gtfs.stops s
  ) x WHERE d <= p_raio_m ORDER BY d
$$;
COMMIT;
ANALYZE;

\echo
\echo 'Base importada:'
SELECT (SELECT count(*) FROM gtfs.routes) AS linhas, (SELECT count(*) FROM gtfs.stops) AS paradas,
       (SELECT count(*) FROM gtfs.trips) AS viagens, (SELECT count(*) FROM gtfs.stop_times) AS horarios,
       (SELECT max(end_date) FROM gtfs.calendar) AS calendario_ate;
