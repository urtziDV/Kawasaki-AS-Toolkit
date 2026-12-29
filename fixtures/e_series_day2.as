.ROBOTDATA1.
ZROBOT.NAME  BX200L-B001
ZSYSTEM  AS_010500_E01
ZCONTROLLER  E01
ZAXIS.NUM  6
.END
.AUXDATA
ZSIGSPEC  512 512 512
ZAUTO_START  autostart.pc
.END
.SIG_COMMENT
OX1 "Gripper Close Valve"
OX2 "Gripper Open"
OX3 "Vacuum Blow"
OX10 "Robot At Home"
OX17 "Part Code Bit0"
OX18 "Part Code Bit1"
OX19 "Part Code Bit2"
OX20 "Part Code Bit3"
OX21 "Part Code Bit4"
OX22 "Part Code Bit5"
OX23 "Part Code Bit6"
OX24 "Part Code Bit7"
WX1001 "Cycle Start"
WX1002 "Part Present"
WX1010 "Safety OK"
WX1017 "PLC Job Bit0"
WX1018 "PLC Job Bit1"
WX1019 "PLC Job Bit2"
WX1020 "PLC Job Bit3"
WX1021 "PLC Job Bit4"
WX1022 "PLC Job Bit5"
WX1023 "PLC Job Bit6"
WX1024 "PLC Job Bit7"
INT2001 "Cell Ready"
INT2002 "Auto Cycle Active"
.END
.PROGRAM main()
  BASE NULL
  TOOL t_gripper
  TYPE $station
  JMOVE #home
  SIGNAL 10
  SWAIT 1001
  SIGNAL -10
  SIGNAL 2002
  job_id = BITS(1017, 8)
  CALL pick_part
  CALL place_part
  BITS(17, 8) = job_id
  cycle_count = cycle_count + 1
  SIGNAL -2002
  JMOVE #p_maint
.END
.PROGRAM pick_part()
  BASE b_infeed
  TOOL t_gripper
  APPRO p_pick, 100
  LMOVE p_pick
  SIGNAL 1
  TWAIT 0.2
  SWAIT 1002
  DEPARTS 100
.END
.PROGRAM place_part()
  BASE b_outfeed
  TOOL t_gripper
  APPRO p_place, 120
  LMOVE p_place
  SIGNAL -1, 2
  DEPARTS 120
.END
.PROGRAM autostart.pc()
10
  IF SIG(1010) THEN
    SIGNAL 2001
  ELSE
    SIGNAL -2001
  END
  TWAIT 0.1
  GOTO 10
.END
.TRANS
p_pick     453.000  -124.000   250.000    0.000  180.000   17.500
p_place    620.000   310.000   180.200    0.000  180.000  -45.000
p_inspect  500.000   100.000   320.000    0.000  180.000    0.000
t_gripper    0.000     0.000   145.000    0.000    0.000    0.000
b_infeed   800.000  -300.000     0.000    0.000    0.000    0.000
b_outfeed  800.000   300.000     0.000    0.000    0.000    0.000
.END
.JOINTS
#home        1.500     0.000     0.000    0.000  -90.000    0.000
#p_maint    90.000   -15.000   -30.000    0.000  -45.000    0.000
.END
.REALS
job_id = 0
cycle_count = 42
.END
.STRINGS
$station = "CELL_01"
.END
.INTER_PANEL_D
1, 2, "START", 2001, main
.END
.INTER_PANEL_TITLE
1, "CELL STATUS"
.END
.INTER_PANEL_COLOR_D
1, 1, 2
.END
