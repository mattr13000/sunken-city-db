// Render the idle sequence at fixed time steps in a local, offline document.
const CAMERA_DISTANCE = 400;
const CAMERA_HEIGHT = 65;
const FAR_PLANE = 1000;
const FRAME_RADIUS_RATIO = 0.6;
const HALF_TURN_DEGREES = 180;
const MILLISECONDS_PER_SECOND = 1000;

window.capture = function capture(settings) {
	try {
		document.body.textContent = renderLoop(settings).join('\n');
	} catch (error) {
		document.body.textContent = String(error.stack || error);
	}
};

function bytes(value) {
	return Uint8Array.from(atob(value), character => character.charCodeAt(0)).buffer;
}

function renderLoop({ model, textures, fps, angle, zoom, fit }) {
	const { mat4, quat } = glMatrix;
	const canvas = document.createElement('canvas');
	canvas.width = canvas.height = 512;
	const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false });
	const data = war3model.parseMDX(bytes(model));
	// Ground glows use additive blending against terrain and have no usable alpha.
	const teamGlow = 2;
	const additive = 3;
	const addAlpha = 4;
	for (const mesh of data.Geosets) {
		const layers = data.Materials[mesh.MaterialID].Layers;
		if (
			layers.every(
				layer =>
					data.Textures[layer.TextureID]?.ReplaceableId === teamGlow ||
					layer.FilterMode === additive ||
					layer.FilterMode === addAlpha,
			)
		) {
			mesh.Faces = new Uint16Array();
		}
	}
	const renderer = new war3model.ModelRenderer(data);
	renderer.initGL(gl);
	// The skin is drawn over the team colour at exactly the same depth.
	gl.depthFunc(gl.LEQUAL);
	for (const [path, content] of Object.entries(textures)) {
		const texture = content.pixels
			? new ImageData(new Uint8ClampedArray(bytes(content.pixels)), content.width, content.height)
			: war3model.getBLPImageData(war3model.decodeBLP(bytes(content)), 0);
		renderer.setTextureImageData(path, [texture]);
	}
	const index = data.Sequences.findIndex(sequence => /^stand(?:\s*-?\s*1)?$/i.test(sequence.Name));
	if (index < 0) throw new Error('Missing Stand sequence');
	renderer.setSequence(index);
	renderer.setTeamColor([1, 0, 0]);
	const {
		Interval: [start, end],
		MinimumExtent: low,
		MaximumExtent: high,
	} = data.Sequences[index];
	const center = low.map((value, i) => (value + high[i]) / 2);
	const radius = (Math.max(...high.map((value, i) => value - low[i])) * FRAME_RADIUS_RATIO) / (fit ? 1 : zoom);
	const radians = (angle * Math.PI) / HALF_TURN_DEGREES;
	const eye = [CAMERA_DISTANCE * Math.cos(radians), CAMERA_DISTANCE * Math.sin(radians), center[2] + CAMERA_HEIGHT];
	const view = mat4.lookAt(mat4.create(), eye, center, [0, 0, 1]);
	const projection = mat4.ortho(mat4.create(), -radius, radius, -radius, radius, 1, FAR_PLANE);
	renderer.setCamera(eye, quat.invert(quat.create(), mat4.getRotation(quat.create(), view)));
	const count = Math.round(((end - start) * fps) / MILLISECONDS_PER_SECOND);
	const draw = frame => {
		renderer.setFrame(start + ((end - start) * frame) / count);
		renderer.update(0);
		gl.depthMask(true);
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
		renderer.render(view, projection, {});
	};
	if (fit) fitCamera(gl, draw, count, { radius, projection, zoom });
	const frames = [];
	for (let frame = 0; frame < count; frame++) {
		draw(frame);
		frames.push(canvas.toDataURL());
	}
	return frames;
}

// MDX sequence extents often include invisible effects. Sample the visible silhouette
// before recording and keep one fixed projection so the camera never follows the idle.
function fitCamera(gl, draw, count, { radius, projection, zoom }) {
	const samples = 16;
	const channels = 4;
	const alpha = channels - 1;
	const coverage = 0.9;
	const size = gl.canvas.width;
	const pixels = new Uint8Array(size * size * channels);
	let left = size,
		bottom = size,
		right = 0,
		top = 0;
	for (let n = 0; n < samples; n++) {
		draw(Math.floor((n * count) / samples));
		gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
		for (let i = 0; i < size * size; i++) {
			if (!pixels[i * channels + alpha]) continue;
			const x = i % size;
			const y = Math.floor(i / size);
			left = Math.min(left, x);
			bottom = Math.min(bottom, y);
			right = Math.max(right, x + 1);
			top = Math.max(top, y + 1);
		}
	}
	if (right <= left || top <= bottom) throw new Error('Empty silhouette');
	const x = ((left + right - size) * radius) / size;
	const y = ((bottom + top - size) * radius) / size;
	const half = (Math.max(right - left, top - bottom) * radius) / (size * coverage * zoom);
	glMatrix.mat4.ortho(projection, x - half, x + half, y - half, y + half, 1, FAR_PLANE);
}
