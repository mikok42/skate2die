export const PROTOCOL_VERSION = 1;

export type Input = {
  accel: boolean;
  brake: boolean;
  jump: boolean;
  jumpPressed: boolean;
  up: boolean;
  upPressed: boolean;
  grab: boolean;
  pop: boolean;
};

export const EMPTY_INPUT: Input = {
  accel: false,
  brake: false,
  jump: false,
  jumpPressed: false,
  up: false,
  upPressed: false,
  grab: false,
  pop: false,
};
