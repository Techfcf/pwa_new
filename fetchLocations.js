const https = require('https');
const fs = require('fs');

async function get(url) {
    return new Promise((resolve, reject) => {
        https.get(url, (res) => {
            if (res.statusCode === 301 || res.statusCode === 302) {
                return get(res.headers.location).then(resolve).catch(reject);
            }
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve(JSON.parse(data));
                } catch (e) {
                    reject(e);
                }
            });
        }).on('error', reject);
    });
}

async function fetchAll() {
    try {
        console.log('Fetching States...');
        const statesRes = await get('https://india-location-hub.in/api/locations/states');
        const states = statesRes.data;
        console.log(`Fetched ${states.length} states.`);

        const fullData = [];
        // Limit to first 10 states for speed and size
        const targetStates = states.slice(0, 10);

        for (const state of targetStates) {
            console.log(`Fetching districts for ${state.name}...`);
            const distRes = await get(`https://india-location-hub.in/api/locations/districts?stateId=${state.id}`);
            const districts = distRes.data;

            const stateObj = {
                id: state.id,
                name: state.name,
                districts: []
            };

            for (const dist of districts) {
                console.log(`Fetching blocks for ${dist.name}...`);
                try {
                    const blockRes = await get(`https://india-location-hub.in/api/locations/talukas?districtId=${dist.id}`);
                    stateObj.districts.push({
                        id: dist.id,
                        name: dist.name,
                        blocks: blockRes.data.map(b => ({ id: b.id, name: b.name }))
                    });
                } catch (e) {
                    stateObj.districts.push({ id: dist.id, name: dist.name, blocks: [] });
                }
            }
            fullData.push(stateObj);
        }

        fs.writeFileSync('public/india-locations-complete.json', JSON.stringify({ states: fullData }, null, 2));
        console.log('COMPLETED! Total States cached: ' + fullData.length);
    } catch (err) {
        console.error('FAILED:', err.message);
    }
}

fetchAll();
