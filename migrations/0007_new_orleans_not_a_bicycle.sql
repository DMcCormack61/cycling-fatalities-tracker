-- The Nov. 27 New Orleans row was published from the first account of a bicyclist.
-- WWL, the NOPD bulletin, and NOLA.com later said he was a pedestrian in a wheelchair.
-- The import loader will not replace a published news row with a pending one, so this
-- runs first and moves the live row to pending. The news file then supplies the corrected text.
update crashes
set verified = false,
    review_status = 'pending'
where id = 'news-a16945c5a40928cb'
  and ingest_source = 'news';
