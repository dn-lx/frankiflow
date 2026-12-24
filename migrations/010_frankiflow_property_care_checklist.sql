-- Property care gets its own checklist, editable in the admin area like the others.
-- Safe to run again: a checklist that already exists is left as it is.
begin;

alter table public.frankiflow_checklists drop constraint if exists frankiflow_checklists_service_key_check;
alter table public.frankiflow_checklists add constraint frankiflow_checklists_service_key_check
  check (service_key in ('buero','wohnung','airbnb','treppenhaus','deep','windows','objektbetreuung'));

insert into public.frankiflow_checklists (service_key, label_de, label_en, sections)
values ('objektbetreuung', 'Objektbetreuung', 'Property care', '[
  {
    "title_de": "Objektkontrolle",
    "title_en": "Property check",
    "optional": false,
    "items": [
      {
        "de": "Vereinbarten Rundgang durch das Objekt machen",
        "en": "Walk through the property as agreed"
      },
      {
        "de": "Eingang, Flure und Gemeinschaftsflächen ansehen",
        "en": "Look over the entrance, corridors and shared areas"
      },
      {
        "de": "Fenster und Türen auf Verschluss prüfen",
        "en": "Check that windows and doors are closed"
      },
      {
        "de": "Sichtbare Schäden oder Auffälligkeiten notieren",
        "en": "Note visible damage or anything unusual"
      },
      {
        "de": "Sauberkeit und Reinigungsbedarf prüfen",
        "en": "Check cleanliness and whether cleaning is needed"
      }
    ]
  },
  {
    "title_de": "Schlüssel & Übergaben",
    "title_en": "Keys & handovers",
    "optional": false,
    "items": [
      {
        "de": "Schlüssel nach Absprache entgegennehmen und übergeben",
        "en": "Receive and hand over keys as agreed"
      },
      {
        "de": "Übergabetermine abstimmen",
        "en": "Arrange handover appointments"
      },
      {
        "de": "Zugang für vereinbarte Termine ermöglichen",
        "en": "Provide access for agreed appointments"
      },
      {
        "de": "Zustand bei der Übergabe festhalten",
        "en": "Record the condition at handover"
      }
    ]
  },
  {
    "title_de": "Organisation & Rückmeldung",
    "title_en": "Organisation & feedback",
    "optional": false,
    "items": [
      {
        "de": "Kleine organisatorische Aufgaben am Objekt erledigen",
        "en": "Take care of small organisational tasks on site"
      },
      {
        "de": "Reinigungstermine mit der Objektbetreuung abstimmen",
        "en": "Coordinate cleaning visits with the property care"
      },
      {
        "de": "Rückmeldung nach dem Termin geben",
        "en": "Report back after the visit"
      },
      {
        "de": "Offene Punkte mit Ihnen besprechen",
        "en": "Discuss open points with you"
      }
    ]
  },
  {
    "title_de": "Nur nach ausdrücklicher Vereinbarung",
    "title_en": "Only by explicit agreement",
    "optional": true,
    "items": [
      {
        "de": "Regelmäßige Kontrollen in festem Rhythmus",
        "en": "Regular checks on a fixed schedule"
      },
      {
        "de": "Betreuung zwischen Gästewechseln in Ferienwohnungen",
        "en": "Care between guest changeovers in holiday rentals"
      },
      {
        "de": "Fotos zur Rückmeldung",
        "en": "Photos with the report"
      },
      {
        "de": "Verbrauchsmaterial prüfen und auffüllen",
        "en": "Check and refill supplies"
      }
    ]
  }
]'::jsonb)
on conflict (service_key) do nothing;

commit;
