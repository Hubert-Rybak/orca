(module
  (import "env" "memory" (memory 256 256))
  (import "env" "text" (func $text (param i32 i32 i32)))
  ;; Render inline {note:...}, {ok:...}, {warn:...} and {error:...} labels.
  (func (export "render") (param $p i32) (param $n i32)
    (param i32 i32 i32)
    (local $end i32) (local $start i32) (local $tone i32) (local $tag i32) (local $ch i32)
    (local.set $end (i32.add (local.get $p) (local.get $n)))
    (local.set $start (local.get $p))
    (loop $read
      (local.set $ch (i32.load8_u (local.get $p)))
      (if (i32.or (i32.eq (local.get $ch) (i32.const 123)) (i32.eq (local.get $ch) (i32.const 125)))
        (then
          (if (i32.gt_u (local.get $p) (local.get $start))
            (then (call $text (local.get $start) (i32.sub (local.get $p) (local.get $start)) (local.get $tone))))
          (local.set $tone (i32.const 0))
          (if (i32.eq (local.get $ch) (i32.const 123))
            (then
              (local.set $tag (i32.load8_u offset=1 (local.get $p)))
              (local.set $tone (i32.const 2))
              (if (i32.eq (local.get $tag) (i32.const 110)) (then (local.set $tone (i32.const 1))))
              (if (i32.eq (local.get $tag) (i32.const 111)) (then (local.set $tone (i32.const 3))))
              (if (i32.eq (local.get $tag) (i32.const 119)) (then (local.set $tone (i32.const 4))))
              (if (i32.eq (local.get $tag) (i32.const 101)) (then (local.set $tone (i32.const 5))))
              (loop $tagend
                (local.set $p (i32.add (local.get $p) (i32.const 1)))
                (if (i32.ge_u (local.get $p) (local.get $end)) (then unreachable))
                (br_if $tagend (i32.ne (i32.load8_u (local.get $p)) (i32.const 58))))))
          (local.set $start (i32.add (local.get $p) (i32.const 1)))))
      (local.set $p (i32.add (local.get $p) (i32.const 1)))
      (br_if $read (i32.lt_u (local.get $p) (local.get $end))))
    (if (i32.gt_u (local.get $p) (local.get $start))
      (then (call $text (local.get $start) (i32.sub (local.get $p) (local.get $start)) (local.get $tone))))))
