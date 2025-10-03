export default class App {
	// Load icons.json (generated from the png/ folder). Then for each PNG create a row showing PNG and SVG.
	static async exists(url) {
		try {
			const r = await fetch(url, { method: 'HEAD' });
			return r.ok;
		} catch (e) {
			return false;
		}
	}
	static toSvgPath(pngPath) {
		// png/foo/bar.png  => svg/foo/bar.svg
		return pngPath.replace(/^png\//, 'svg/').replace(/\.png$/, '').replace(/\.svg$/, '') + '.svg';
	}
	
	static getIconName(pngPath) {
		// png/folder/icon.png => icon.png
		// png/icon.png => icon.png
		const parts = pngPath.split('/');
		return parts[parts.length - 1].replace(/\.png$/, '');
	}
	
	static getFolder(pngPath) {
		// png/folder/icon.png => folder
		// png/icon.png => root
		const parts = pngPath.split('/');
		return parts.length > 2 ? parts[1] : 'root';
	}
	static async build() {
		const grid = document.getElementById('grid');
		const summary = document.getElementById('summary');
		const showMissingCheckbox = document.getElementById('show-missing');
	
		const res = await fetch('icons.json');
		const pngs = await res.json();
	
		let total = pngs.length, found = 0, missing = 0;
	
		// Pre-check SVG existence in parallel but rate-limit a bit to avoid DOSing local filesystem
		const checks = pngs.map(p => ({ png: p, svg: this.toSvgPath(p), folder: this.getFolder(p), name: this.getIconName(p) }));
		// check in batches
		const batchSize = 80;
		for (let i = 0; i < checks.length; i += batchSize) {
			const batch = checks.slice(i, i + batchSize);
			await Promise.all(batch.map(async obj => {
				obj.svgExists = await this.exists(obj.svg);
			}));
			// update summary while we wait
			const done = Math.min(i + batchSize, checks.length);
			summary.textContent = `Scanning icons: ${done}/${checks.length} checked...`;
		}
	
		// Group by folder
		const byFolder = {};
		checks.forEach(obj => {
			if (!byFolder[obj.folder]) byFolder[obj.folder] = [];
			byFolder[obj.folder].push(obj);
		});
	
		// Sort folders - put 'root' first, then alphabetically
		const folderNames = Object.keys(byFolder).sort((a, b) => {
			if (a === 'root') return -1;
			if (b === 'root') return 1;
			return a.localeCompare(b);
		});
	
		// build sections
		for (const folderName of folderNames) {
			const section = document.createElement('div'); section.className = 'section';
			const header = document.createElement('div'); header.className = 'section-header';
			header.textContent = folderName === 'root' ? 'Root Icons' : folderName;
			section.appendChild(header);
	
			const sectionGrid = document.createElement('div'); sectionGrid.className = 'section-grid';
			section.appendChild(sectionGrid);
	
			const items = byFolder[folderName];
			items.sort((a, b) => a.name.localeCompare(b.name)); // sort by name within folder
	
			for (const obj of items) {
				const card = document.createElement('div'); card.className = 'icon-card';
	
				const iconRow = document.createElement('div'); iconRow.className = 'icon-row';
	
				const pngCell = document.createElement('div'); pngCell.className = 'icon-cell png';
				const pngImg = document.createElement('img'); pngImg.src = obj.png; pngImg.alt = obj.png;
				pngImg.title = 'PNG: ' + obj.name;
				pngCell.appendChild(pngImg);
	
				const svgCell = document.createElement('div'); svgCell.className = 'icon-cell svg';
				const svgImg = document.createElement('img'); svgImg.src = obj.svg; svgImg.alt = obj.svg;
				svgImg.title = 'SVG: ' + obj.name + (obj.svgExists ? '' : ' (missing)');
				if (!obj.svgExists) svgImg.classList.add('missing');
				svgCell.appendChild(svgImg);
	
				iconRow.appendChild(pngCell);
				iconRow.appendChild(svgCell);
	
				const nameDiv = document.createElement('div'); nameDiv.className = 'icon-name';
				nameDiv.textContent = obj.name;
	
				const statusDiv = document.createElement('div'); statusDiv.className = 'icon-status';
				statusDiv.textContent = obj.svgExists ? '✓' : '✗';
				statusDiv.style.color = obj.svgExists ? '#4a9' : '#c66';
	
				card.appendChild(iconRow);
				card.appendChild(nameDiv);
				card.appendChild(statusDiv);
	
				sectionGrid.appendChild(card);
	
				if (obj.svgExists) found++; else missing++;
			}
	
			grid.appendChild(section);
		}
	
		summary.textContent = `Total PNGs: ${total} — SVG found: ${found} — SVG missing: ${missing}`;
	
		showMissingCheckbox.addEventListener('change', () => {
			const hide = !showMissingCheckbox.checked;
			document.querySelectorAll('.icon-card').forEach(card => {
				const img = card.querySelector('.svg img');
				if (img && img.classList.contains('missing')) {
					card.style.display = hide ? 'none' : '';
				}
			});
		});
	}
}


App.build().catch(e => {
	document.getElementById('summary').textContent = 'Error building icons: ' + e;
	console.error(e);
});
