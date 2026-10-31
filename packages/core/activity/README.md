# @tc96/activity

The activity trail contract. `./contract/query` is table-free (the browser imports it). The trail's subject is a
`record_type` and a `record_id` with no FK, so it outlives its record.
