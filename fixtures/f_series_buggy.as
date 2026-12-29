.ROBOTDATA1.
ZROBOT.NAME  RS007L-B001
ZSYSTEM  AS_020100_F01
ZCONTROLLER  F01
ZAXIS.NUM  6
.END
.AUXDATA
ZSIGSPEC  512 512 512
.END
.SIG_COMMENT
1 "Clamp Close"
2 "Clamp Open"
1001 "Start Request"
1005 "Emergency Stop Feedback"
.END
.PROGRAM main()
  BASE NULL
  TOOL t_work
  LMOVE p_work
  CALL nonexistent_sub
  GOTO 999
  SIGNAL 1005
  SIGNAL 35
  SWAIT 1999
  BITS(509, 8) = 1
  BITS(1, 8) = 3
  BITS(5, 8) = 4
  LMOVE p_undefined
  CALL motion_no_frame
  CALL motion_mixed_frame
.END
.PROGRAM motion_no_frame()
  LMOVE p_work
.END
.PROGRAM motion_mixed_frame()
  TOOL t_work
  BASE NULL
  LMOVE p_work
  TOOL t_alt
  LMOVE p_work
.END
.PROGRAM dead_sub()
  TYPE "Never called"
.END
.PROGRAM autostart.pc()
  WHILE 1 DO
    IF SIG(1001) THEN
      SIGNAL 1
    ELSE
      SIGNAL 2
    END
  END
.END
.TRANS
p_work   300.000  100.000  200.000   0.000  180.000   0.000
p_orphan 100.000  200.000  300.000   0.000  180.000   0.000
t_work     0.000    0.000  120.000   0.000    0.000   0.000
t_alt      0.000    0.000  180.000   0.000    0.000   0.000
.END
.REALS
unused_real = 1
.END
