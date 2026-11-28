# facts_check v1

Check these claims against the search results. Remove unsupported claims, fix conflicts, and lower confidence where the sources disagree. Keep ids stable.
Return ONLY JSON:
{"facts":[{"id":"f1","claim":"...","sources":["https://..."],"confidence":"high|medium|low","conflicts":[]}]}

Claims:
{{facts}}

Search results:
{{search}}
