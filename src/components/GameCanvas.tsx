import React, { useRef, useEffect, useState } from 'react';
import * as PIXI from 'pixi.js';
import _ from 'lodash';
import * as math from '../math';
import { config } from '../config';
import { Segment } from '../mapgen';
import { Building, buildingFactory, buildingsInRangeOf } from '../building';
import { astar, PathLocation } from '../astar';
import { Quadtree } from 'quadtree-js';
import { mapStore } from '../stores/MapStore';
import { MapActions } from '../actions/MapActions';

export const GameCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pixiRenderer = useRef<PIXI.Renderer | null>(null);
  const stage = useRef<PIXI.Container | null>(null);
  const zoomContainer = useRef<PIXI.Container | null>(null);
  const drawables = useRef<PIXI.Container | null>(null);
  const camera = useRef({ x: 0, y: -500, vx: 0, vy: 0 });
  const [segments, setSegments] = useState<Segment[]>(mapStore.getSegments());
  const [qTree, setQTree] = useState<Quadtree | null>(mapStore.getQTree());

  const onMapChange = () => {
    setSegments([...mapStore.getSegments()]);
    setQTree(mapStore.getQTree());
  };

  useEffect(() => {
    mapStore.addChangeListener(onMapChange);

    if (canvasRef.current) {
      const rendererWidth = canvasRef.current.offsetWidth * window.devicePixelRatio;
      const rendererHeight = canvasRef.current.offsetHeight * window.devicePixelRatio;

      pixiRenderer.current = new PIXI.Renderer({
        width: rendererWidth,
        height: rendererHeight,
        view: canvasRef.current,
        backgroundColor: 0x3D7228,
        antialias: true,
      });

      stage.current = new PIXI.Container();
      zoomContainer.current = new PIXI.Container();
      drawables.current = new PIXI.Container();

      stage.current.addChild(zoomContainer.current);
      zoomContainer.current.addChild(drawables.current);

      zoomContainer.current.x = rendererWidth / 2;
      zoomContainer.current.y = rendererHeight / 2;

      MapActions.generate(new Date().getTime());

      let animationFrameId: number;

      const animate = () => {
        if (pixiRenderer.current && stage.current && zoomContainer.current && drawables.current) {
          zoomContainer.current.scale.x = mapStore.getTargetZoom();
          zoomContainer.current.scale.y = mapStore.getTargetZoom();

          drawables.current.x = -camera.current.x;
          drawables.current.y = -camera.current.y;

          pixiRenderer.current.render(stage.current);
        }
        animationFrameId = requestAnimationFrame(animate);
      };

      animate();

      return () => {
        cancelAnimationFrame(animationFrameId);
        mapStore.removeChangeListener(onMapChange);
        pixiRenderer.current?.destroy();
      };
    }
  }, []);

  useEffect(() => {
    if (drawables.current && segments.length > 0) {
      drawables.current.removeChildren();

      for (const segment of segments) {
        const graphics = new PIXI.Graphics();
        graphics.lineStyle(segment.width, segment.q.color || 0xA1AFA9);
        graphics.moveTo(segment.r.start.x, segment.r.start.y);
        graphics.lineTo(segment.r.end.x, segment.r.end.y);
        drawables.current.addChild(graphics);
      }
    }
  }, [segments]);

  return <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} />;
};
